#include <gtk/gtk.h>
#include <stdio.h>
#include <string.h>

typedef struct {
    GMainLoop *loop;
    int status;
} Selection;

static void finish(GtkNativeDialog *dialog, int response, gpointer data) {
    Selection *selection = data;
    if (response == GTK_RESPONSE_ACCEPT) {
        GFile *file = gtk_file_chooser_get_file(GTK_FILE_CHOOSER(dialog));
        char *path = file ? g_file_get_path(file) : NULL;
        if (path) {
            if (puts(path) == EOF) selection->status = 1;
        } else {
            fputs("请选择本机路径\n", stderr);
            selection->status = 1;
        }
        g_free(path);
        g_clear_object(&file);
    }
    g_main_loop_quit(selection->loop);
}

int main(int argc, char **argv) {
    if (argc < 2 || argc > 3) return 2;
    gboolean folder = strcmp(argv[1], "directory") == 0;
    if (!folder && strcmp(argv[1], "save") != 0) return 2;
    g_set_application_name("Local API");
    if (!gtk_init_check()) {
        fputs("无法打开系统文件选择器\n", stderr);
        return 1;
    }
    GtkFileChooserNative *dialog = gtk_file_chooser_native_new(
        g_dgettext("gtk40", folder ? "Select Folder" : "Save File"), NULL,
        folder ? GTK_FILE_CHOOSER_ACTION_SELECT_FOLDER : GTK_FILE_CHOOSER_ACTION_SAVE,
        NULL, NULL);
    if (!folder && argc == 3)
        gtk_file_chooser_set_current_name(GTK_FILE_CHOOSER(dialog), argv[2]);
    Selection selection = {g_main_loop_new(NULL, FALSE), 0};
    g_signal_connect(dialog, "response", G_CALLBACK(finish), &selection);
    gtk_native_dialog_show(GTK_NATIVE_DIALOG(dialog));
    g_main_loop_run(selection.loop);
    g_object_unref(dialog);
    g_main_loop_unref(selection.loop);
    return selection.status;
}
