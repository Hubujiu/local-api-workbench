on run arguments
    try
        activate
        if item 1 of arguments is "directory" then
            set selection to choose folder
        else
            set selection to choose file name default name (item 2 of arguments)
        end if
        return POSIX path of selection
    on error number -128
        return ""
    end try
end run
